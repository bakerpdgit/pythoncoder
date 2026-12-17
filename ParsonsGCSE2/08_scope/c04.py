# start
def countLetter(text, letter):
    count = 0
    for character in text:
        if character == letter:
            count = count + 1
    return (count)
    print(count) #distractor
# end
word = input("Word: ").lower()
print("It has " + str(countLetter(word, "e")) + " e's")
