# CONSTANTS

ALLVOWELS = "aeiou"

# GLOBAL VARIABLES

vowels = []
word = ""
result = ""

# SUBPROGRAMS

def findVowels(pText):
    # the vowels found so far, in order
    found = []
    # check each letter of the text in turn
    for letter in pText:
        # a letter that appears in ALLVOWELS is a vowel
        if ALLVOWELS.find(letter) != -1:
            found.append(letter)
    # hand the list back to the caller
    return found

# MAIN PROGRAM

# input the chosen lowercase word
word = input("Enter a word: ")

# find the vowels of the word, in order
vowels = findVowels(word)

# join them back together from the last vowel to the first
for index in range(len(vowels) - 1, -1, -1):
    result = result + vowels[index]

# output the reversed vowels
print(result)
