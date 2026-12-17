marks = [12, -1, 15, -1, -1, 9]
# start
index = 0
while index < len(marks):
    if marks[index] == -1:
        del marks[index]
    else:
        index = index + 1
for index in range(len(marks)): #distractor
# end
print(marks)
