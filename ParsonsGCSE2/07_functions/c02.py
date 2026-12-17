# start
def validMark(text):
    valid = False
    if text.isdigit() and int(text) <= 100:
        valid = True
    return (valid)
    if int(text) <= 100 and text.isdigit(): #distractor
# end
mark = input("Enter a mark out of 100: ")
while not validMark(mark):
    print("That is not a valid mark")
    mark = input("Enter a mark out of 100: ")
print("Mark accepted: " + mark)
